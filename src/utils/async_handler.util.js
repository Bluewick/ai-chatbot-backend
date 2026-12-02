export const async_handler = (controller_fn) => {
  return (req, res, next) => {
    Promise.resolve(controller_fn(req, res, next)).catch(next);
  };
};

export default async_handler;
